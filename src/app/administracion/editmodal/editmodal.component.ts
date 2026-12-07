import { Component, Inject } from '@angular/core';
import { BaseModal, ModalService, NotificationDisplayService, NotificationService } from 'carbon-components-angular';
import { SocioService } from '../listasocios/socio.service';
import { Router } from '@angular/router';
import { Db2Service } from '../../services/db2.service';

interface SelectOption {
	value: string;
	label: string;
}

// One editable text column of COOPESOCIOS. maxLength = column length in db2.
interface SocioField {
	key: string;
	label: string;
	maxLength: number;
	required?: boolean;
	options?: SelectOption[];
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
	{ key: 'codpais', label: 'Código País', maxLength: 5 },
	{ key: 'nombreempleado', label: 'Nombre', maxLength: 70, required: true },
	{ key: 'emailempleado', label: 'Email', maxLength: 70 },
	{ key: 'emailempleado2', label: 'Email 2', maxLength: 70 }
];

// Datos personales (V11, sincronizados desde AS400)
const PERSONAL_FIELDS: SocioField[] = [
	{ key: 'tipdid', label: 'Tipo de documento', maxLength: 1 },
	{ key: 'docide', label: 'Documento de identidad', maxLength: 11 },
	{ key: 'apepat', label: 'Apellido paterno', maxLength: 20 },
	{ key: 'apemat', label: 'Apellido materno', maxLength: 20 },
	{ key: 'nombre', label: 'Nombres', maxLength: 30 },
	{ key: 'direcc', label: 'Dirección', maxLength: 80 },
	{ key: 'locali', label: 'Distrito', maxLength: 40 },
	{ key: 'provin', label: 'Provincia', maxLength: 40 },
	{ key: 'depart', label: 'Departamento', maxLength: 40 },
	{ key: 'ncompl', label: 'Nombre completo de ubicación', maxLength: 60 },
	{ key: 'nombc2', label: 'Correo', maxLength: 50 },
	{ key: 'telcel', label: 'Celular', maxLength: 9 },
	{ key: 'nacion', label: 'Nacionalidad', maxLength: 1, options: [
		{ value: '1', label: 'Peruana' },
		{ value: '2', label: 'Extranjera' }
	] },
	{ key: 'cciuda', label: 'Código de ciudad', maxLength: 6 },
	{ key: 'nomcon', label: 'Nombre del cónyuge', maxLength: 40 },
	{ key: 'dnicy', label: 'DNI del cónyuge', maxLength: 8 },
	{ key: 'estciv', label: 'Estado civil', maxLength: 1, options: [
		{ value: 'S', label: 'Soltero' },
		{ value: 'C', label: 'Casado' },
		{ value: 'D', label: 'Divorciado' },
		{ value: 'V', label: 'Viudo' }
	] },
	{ key: 'cargam', label: 'Cargas familiares', maxLength: 2 },
	{ key: 'oficio', label: 'Profesión', maxLength: 20 },
	{ key: 'secto1', label: 'N.º de hijos', maxLength: 2 }
];

const FLAGS: SocioFlag[] = [
	{ key: 'inbluepages', label: '¿Empleado activo en la compañía?', yes: 'Activo', no: 'Jubilado' },
	{ key: 'activo', label: '¿Socio actual?', yes: 'Activo', no: 'Ex Socio (Inactivo)' },
	{ key: 'isadmin', label: '¿Administrador del portal?', yes: 'Sí', no: 'No' }
];

const COMPANIES = ['IBM', 'KYNDRYL'];

@Component({
	selector: 'app-editmodal',
	templateUrl: './editmodal.component.html',
	styleUrls: ['./editmodal.component.scss']
})
export class EditmodalComponent extends BaseModal {

	readonly mainFields = MAIN_FIELDS;
	readonly personalFields: SocioField[];
	readonly flags = FLAGS;
	readonly companies = COMPANIES;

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
		this.personalFields = PERSONAL_FIELDS.map(f => ({ ...f, options: this.withCurrentValue(f) }));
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
		return MAIN_FIELDS.concat(PERSONAL_FIELDS)
			.filter(f => f.required)
			.every(f => this.trim(this.socio[f.key]) !== '');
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
			if (value !== this.original[k]) { changes[k] = value; }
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
			if (!(isPersonal && value === '')) { socio[k] = value; }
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
		socio.company = this.trim(socio.company) || 'IBM';
		socio.uuid = this.trim(socio.uuid);
		return socio;
	}

	// Keeps a value already stored in db2 selectable even if it is not in the known catalog
	private withCurrentValue(field: SocioField): SelectOption[] {
		if (!field.options) {
			return undefined;
		}
		const current = this.socio[field.key];
		if (current && !field.options.some(o => o.value === current)) {
			return field.options.concat({ value: current, label: current });
		}
		return field.options;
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
