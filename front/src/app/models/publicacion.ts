export interface Autor {
  _id: string;
  nombre: string;
  apellido: string;
  nombreUsuario: string;
  imagenPerfil: string;
}

export interface Publicacion {
  _id: string;
  titulo: string;
  mensaje: string;
  imagen: string;
  autor: Autor;
  cantidadMeGusta: number;
  cantidadComentarios: number;
  cantidadGuardados: number;
  cantidadCompartidos: number;
  leDiMeGusta: boolean;
  laGuarde: boolean;
  createdAt: string;
}

export interface Comentario {
  _id: string;
  mensaje: string;
  autor: Autor;
  modificado: boolean;
  createdAt: string;
}

export type OrdenPublicaciones =
  | 'fecha'
  | 'meGusta'
  | 'guardados'
  | 'compartidos';

export interface RespuestaPublicaciones {
  publicaciones: Publicacion[];
  total: number;
  offset: number;
  limit: number;
}

export interface RespuestaComentarios {
  comentarios: Comentario[];
  total: number;
  offset: number;
  limit: number;
}

export interface RespuestaMeGusta {
  cantidadMeGusta: number;
  leDiMeGusta: boolean;
}

export interface RespuestaGuardado {
  cantidadGuardados: number;
  laGuarde: boolean;
}

export interface PublicacionCompartida {
  fechaCompartida: string;
  compartidaPor: Autor;
  publicacion: Publicacion;
}

export interface RespuestaCompartidas {
  compartidas: PublicacionCompartida[];
  total: number;
  offset: number;
  limit: number;
}
