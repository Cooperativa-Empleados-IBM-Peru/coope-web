export interface CoopeSocios {
		uuid: string;
		activo: boolean;
		codempleado: string;
		codpais: string;
		company: string;
		emailempleado: string;
		emailempleado2: string;
		fecmodificacion: string;
		inbluepages: boolean;
		isadmin: boolean;
		nombreempleado: string;
		// Datos personales (opcionales, migraciones V11 / V16)
		tipodocid?: string;
		docidnro?: string;
		apellidopat?: string;
		apellidomat?: string;
		nombres?: string;
		direccion?: string;
		distrito?: string;
		provincia?: string;
		departamento?: string;
		ubicacion?: string;
		celular?: string;
		nacionalidad?: string;
		ciudad?: string;
		nombreconyuge?: string;
		dniconyuge?: string;
		estadocivil?: string;
		cargafamiliar?: number;
		profesion?: string;
		nhijos?: number;
	}
