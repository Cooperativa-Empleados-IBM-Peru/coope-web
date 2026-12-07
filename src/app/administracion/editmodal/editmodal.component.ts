import { Component, Inject } from '@angular/core';
import { BaseModal, ModalService, NotificationDisplayService, NotificationService } from 'carbon-components-angular';
import { SocioService } from '../listasocios/socio.service';
import { Router } from '@angular/router';
import { Db2Service } from '../../services/db2.service';

interface SelectOption {
	value: string;
	label: string;
}

// Lookup tables (V14). The id is what is stored in COOPESOCIOS; the label is what the user sees.
type CatalogName = 'tipodocid' | 'nacionalidad' | 'estadocivil' | 'company';

interface Catalog {
	name: CatalogName;
	idKey: string;
	labelKey: string;
}

const CATALOGS: Catalog[] = [
	{ name: 'tipodocid', idKey: 'tipodocid', labelKey: 'docid' },
	{ name: 'nacionalidad', idKey: 'nacionalidadid', labelKey: 'nacionalidad' },
	{ name: 'estadocivil', idKey: 'estadocivilid', labelKey: 'estadocivil' },
	{ name: 'company', idKey: 'company', labelKey: 'company' }
];

// One editable column of COOPESOCIOS. maxLength = column length in db2.
interface SocioField {
	key: string;
	label: string;
	maxLength: number;
	required?: boolean;
	// Dropdown filled from a lookup table
	catalog?: CatalogName;
	// INTEGER column
	numeric?: boolean;
}

// One BOOLEAN column of COOPESOCIOS
interface SocioFlag {
	key: string;
	label: string;
	yes: string;
	no: string;
}

// Datos de socio (V1 / V7)
const MAIN_FIELDS: SocioField[] = [
	{ key: 'codempleado', label: 'Código Empleado', maxLength: 15, required: true },
	{ key: 'codpais', label: 'Código País', maxLength: 5, required: true },
	{ key: 'emailempleado', label: 'Email', maxLength: 70, required: true },
	{ key: 'emailempleado2', label: 'Email 2', maxLength: 70 },
	{ key: 'nombreempleado', label: 'Nombre Empleado', maxLength: 70, required: true }
];

// Datos personales (V11, renombrados en V16)
const PERSONAL_FIELDS: SocioField[] = [
	{ key: 'tipodocid', label: 'Tipo de documento', maxLength: 1, catalog: 'tipodocid' },
	{ key: 'docidnro', label: 'Documento de identidad', maxLength: 11 },
	{ key: 'apellidopat', label: 'Apellido paterno', maxLength: 20 },
	{ key: 'apellidomat', label: 'Apellido materno', maxLength: 20 },
	{ key: 'nombres', label: 'Nombres', maxLength: 30 },
	{ key: 'direccion', label: 'Dirección', maxLength: 80 },
	{ key: 'distrito', label: 'Distrito', maxLength: 40 },
	{ key: 'provincia', label: 'Provincia', maxLength: 40 },
	{ key: 'departamento', label: 'Departamento', maxLength: 40 },
	{ key: 'ubicacion', label: 'Nombre completo de ubicación', maxLength: 60 },
	{ key: 'celular', label: 'Celular', maxLength: 9 },
	{ key: 'nacionalidad', label: 'Nacionalidad', maxLength: 1, catalog: 'nacionalidad' },
	{ key: 'ciudad', label: 'Código de ciudad', maxLength: 6 },
	{ key: 'nombreconyuge', label: 'Nombre del cónyuge', maxLength: 40 },
	{ key: 'dniconyuge', label: 'DNI del cónyuge', maxLength: 8 },
	{ key: 'estadocivil', label: 'Estado civil', maxLength: 1, catalog: 'estadocivil' },
	{ key: 'cargafamiliar', label: 'Cargas familiares', maxLength: 4, numeric: true },
	{ key: 'profesion', label: 'Profesión', maxLength: 40 },
	{ key: 'nhijos', label: 'N.º de hijos', maxLength: 4, numeric: true }
];

const FLAGS: SocioFlag[] = [
	{ key: 'inbluepages', label: '¿Empleado activo en la compañía?', yes: 'Activo', no: 'Jubilado' },
	{ key: 'activo', label: '¿Socio actual?', yes: 'Activo', no: 'Ex Socio (Inactivo)' },
	{ key: 'isadmin', label: '¿Administrador del portal?', yes: 'Sí', no: 'No' }
];

const DEFAULT_COMPANY = 'IBM';

@Component({
	selector: 'app-editmodal',
	templateUrl: './editmodal.component.html',
	styleUrls: ['./editmodal.component.scss']
})
export class EditmodalComponent extends BaseModal {

	readonly mainFields = MAIN_FIELDS;
	readonly personalFields = PERSONAL_FIELDS;
	readonly flags = FLAGS;

	// Dropdown / radio options per catalog name, filled from the lookup tables
	catalogOptions: { [name: string]: SelectOption[] } = {};

	// Snapshot used to send only the modified fields on update
	private original: any;

	constructor(
		@Inject('modalText') public modalText,
		@Inject('size') public size,
		@Inject('data') public data,
		@Inject('socio') public socio,
		protected modalService: ModalService,
		public socioService: SocioService,
		private router: Router,
		public db2Service: Db2Service,
		protected notificationService: NotificationService,
		protected notificationDisplayService: NotificationDisplayService
	) {
		super();
		// Work on a copy, so "Cancelar" leaves the caller's object untouched
		this.socio = this.normalize({ ...this.socio });
		this.original = { ...this.socio };
		this.refreshOptions();
		this.loadCatalogs();
	}

	// Options of a catalog-backed field (the stored id is the value, its description the label)
	optionsFor(name: CatalogName): SelectOption[] {
		return this.catalogOptions[name] || [];
	}

	private loadCatalogs() {
		CATALOGS.forEach(c => {
			this.db2Service.getCatalog(c.name).subscribe(
				(rows: any[]) => {
					this.catalogOptions[c.name] = (rows || []).map(r => ({
						value: this.trim(r[c.idKey]),
						label: this.trim(r[c.labelKey])
					}));
					this.refreshOptions();
				},
				() => this.refreshOptions()
			);
		});
	}

	// A value already stored in db2 stays selectable even if it is not in the catalog (yet)
	private refreshOptions() {
		const current: { [name: string]: string } = { company: this.socio.company };
		PERSONAL_FIELDS.filter(f => f.catalog).forEach(f => current[f.catalog] = this.socio[f.key]);
		CATALOGS.forEach(c => {
			const options = this.catalogOptions[c.name] || [];
			const value = current[c.name];
			this.catalogOptions[c.name] = value && !options.some(o => o.value === value)
				? options.concat({ value, label: value })
				: options;
		});
	}

	get isNew(): boolean {
		return this.data !== 1;
	}

	onChangeField(key: string, event) {
		this.socio[key] = event.target.value;
	}

	onChangeFlag(key: string, event) {
		this.socio[key] = event.value === 'si';
	}

	onChangeCompany(event) {
		this.socio.company = event.value;
	}

	isValid(): boolean {
		const fields = MAIN_FIELDS.concat(PERSONAL_FIELDS);
		return fields.filter(f => f.required).every(f => this.trim(this.socio[f.key]) !== '')
			&& fields.filter(f => f.numeric).every(f => /^\d*$/.test(this.trim(this.socio[f.key])));
	}

	saveSocio(btn: number) {
		if (!this.isValid()) {
			return;
		}
		this.socio.fecmodificacion = new Date().toISOString();

		if (btn === 1) {
			this.db2Service.patchSocio(this.trim(this.socio.uuid), this.getChanges()).subscribe((response: any) => {
				this.redirectTo('/administracion/listasocios');
				this.modalService.destroy();
				setTimeout(() => {
					this.showNotification(1);
				}, 2000);
			});
		} else {
			this.db2Service.addSocio(this.getNewSocio()).subscribe(() => {
				this.redirectTo('/administracion/listasocios');
				this.modalService.destroy();
				setTimeout(() => {
					this.showNotification(2);
				}, 2000);
			});
		}
	}

	// Every editable column whose value changed, plus the modification timestamp
	private getChanges(): any {
		const changes: any = { fecmodificacion: this.socio.fecmodificacion };
		this.editableKeys().forEach(k => {
			const value = this.clean(this.socio[k]);
			if (value !== this.original[k]) { changes[k] = this.toDbValue(k, value); }
		});
		return changes;
	}

	// Full record for an insert. Empty optional personal fields are left out so they stay NULL in db2.
	private getNewSocio(): any {
		const socio: any = {
			uuid: this.db2Service.generateUUID(),
			fecmodificacion: this.socio.fecmodificacion
		};
		this.editableKeys().forEach(k => {
			const value = this.clean(this.socio[k]);
			const isPersonal = PERSONAL_FIELDS.some(f => f.key === k);
			if (!(isPersonal && value === '')) { socio[k] = this.toDbValue(k, value); }
		});
		return socio;
	}

	private editableKeys(): string[] {
		return MAIN_FIELDS.concat(PERSONAL_FIELDS).map(f => f.key)
			.concat(FLAGS.map(f => f.key))
			.concat('company');
	}

	// db2 CHAR columns come back blank-padded and BOOLEAN may come back as 0/1
	private normalize(socio: any): any {
		MAIN_FIELDS.concat(PERSONAL_FIELDS).forEach(f => socio[f.key] = this.trim(socio[f.key]));
		FLAGS.forEach(f => socio[f.key] = this.toBoolean(socio[f.key]));
		socio.company = this.trim(socio.company) || DEFAULT_COMPANY;
		socio.uuid = this.trim(socio.uuid);
		return socio;
	}

	// INTEGER columns are sent as numbers (null when cleared); everything else as typed
	private toDbValue(key: string, value: any): any {
		if (PERSONAL_FIELDS.some(f => f.key === key && f.numeric)) {
			return value === '' ? null : Number(value);
		}
		return value;
	}

	private clean(value: any): any {
		return typeof value === 'string' ? value.trim() : value;
	}

	private trim(value: any): string {
		return value === null || value === undefined ? '' : String(value).trim();
	}

	private toBoolean(value: any): boolean {
		return value === true || value === 1 || value === '1' || value === 'true';
	}

	redirectTo(uri: string) {
		this.router.navigateByUrl('/', {skipLocationChange: true}).then(() =>
		this.router.navigate([uri]));
	}
	showNotification(btn: number) {
		switch (btn) {
			case 1:
				this.notificationService.showToast ({
					type: 'success',
					title: 'Excelente',
					subtitle: 'Se han realizado los cambios'  ,
					target: '.notification-container',
					duration: 6000
				});
				break;
			case 2:
				this.notificationService.showNotification ({
					type: 'success',
					title: 'Excelente',
					subtitle: 'Se han añadido un nuevo socio'  ,
					target: '.notification-container',
					duration: 6000
				});
				break;
		}
	}
}
