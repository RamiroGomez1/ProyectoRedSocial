import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, PipelineStage, Types } from 'mongoose';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { PayloadToken } from '../auth/interfaces/payload.interface';
import {
  Perfil,
  Usuario,
  UsuarioDocument,
} from '../usuarios/schemas/usuario.schema';
import { Publicacion, PublicacionDocument } from './schemas/publicacion.schema';
import { MeGusta, MeGustaDocument } from './schemas/me-gusta.schema';
import { Compartido, CompartidoDocument } from './schemas/compartido.schema';
import { CrearPublicacionDto } from './dto/crear-publicacion.dto';
import { ListarPublicacionesDto } from './dto/listar-publicaciones.dto';
import { CompartirPublicacionDto } from './dto/compartir-publicacion.dto';
import { PaginacionDto } from './dto/paginacion.dto';

export const CAMPOS_AUTOR = 'nombre apellido nombreUsuario imagenPerfil';

const ORDENES: Record<string, Record<string, 1 | -1>> = {
  fecha: { createdAt: -1 },
  meGusta: { cantidadMeGusta: -1, createdAt: -1 },
  guardados: { cantidadGuardados: -1, createdAt: -1 },
  compartidos: { cantidadCompartidos: -1, createdAt: -1 },
};

@Injectable()
export class PublicacionesService {
  constructor(
    @InjectModel(Publicacion.name)
    private publicacionModel: Model<PublicacionDocument>,
    @InjectModel(MeGusta.name) private meGustaModel: Model<MeGustaDocument>,
    @InjectModel(Compartido.name)
    private compartidoModel: Model<CompartidoDocument>,
    @InjectModel(Usuario.name) private usuarioModel: Model<UsuarioDocument>,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  async crear(
    dto: CrearPublicacionDto,
    autorId: string,
    imagen?: Express.Multer.File,
  ) {
    const urlImagen = imagen
      ? await this.cloudinaryService.subirImagen(imagen, 'publicaciones', 1080)
      : '';

    const creada = await this.publicacionModel.create({
      titulo: dto.titulo,
      mensaje: dto.mensaje,
      imagen: urlImagen,
      autor: new Types.ObjectId(autorId),
    });

    const publicacion = await this.publicacionModel
      .findById(creada._id)
      .populate('autor', CAMPOS_AUTOR)
      .lean();
    return this.formatear(publicacion, autorId);
  }

  async listar(query: ListarPublicacionesDto, usuarioActualId: string) {
    const filtro: Record<string, unknown> = { activa: true };
    if (query.usuario) filtro.autor = new Types.ObjectId(query.usuario);

    const orden = ORDENES[query.orden] ?? ORDENES.fecha;

    const [publicaciones, total] = await Promise.all([
      this.publicacionModel
        .find(filtro)
        .sort(orden)
        .skip(query.offset)
        .limit(query.limit)
        .populate('autor', CAMPOS_AUTOR)
        .lean(),
      this.publicacionModel.countDocuments(filtro),
    ]);

    return {
      publicaciones: publicaciones.map((p) => this.formatear(p, usuarioActualId)),
      total,
      offset: query.offset,
      limit: query.limit,
    };
  }

  async obtener(id: string, usuarioActualId: string) {
    const publicacion = await this.publicacionModel
      .findOne({ _id: id, activa: true })
      .populate('autor', CAMPOS_AUTOR)
      .lean();

    if (!publicacion) {
      throw new NotFoundException('La publicación no existe o fue eliminada');
    }
    return this.formatear(publicacion, usuarioActualId);
  }

  async eliminar(id: string, usuario: PayloadToken) {
    const publicacion = await this.buscarActiva(id);

    const esAutor = publicacion.autor.toString() === usuario.sub;
    const esAdmin = usuario.perfil === Perfil.ADMINISTRADOR;
    if (!esAutor && !esAdmin) {
      throw new ForbiddenException('Solo podés eliminar tus propias publicaciones');
    }

    publicacion.activa = false;
    await publicacion.save();
    return { mensaje: 'Publicación eliminada' };
  }

  async darMeGusta(id: string, usuarioId: string) {
    await this.buscarActiva(id);
    const uid = new Types.ObjectId(usuarioId);

    const resultado = await this.publicacionModel.updateOne(
      { _id: id, meGusta: { $ne: uid } },
      { $push: { meGusta: uid }, $inc: { cantidadMeGusta: 1 } },
    );
    if (resultado.modifiedCount === 0) {
      throw new ConflictException('Ya le diste me gusta a esta publicación');
    }
    await this.meGustaModel.create({
      publicacion: new Types.ObjectId(id),
      usuario: uid,
    });

    return this.estadoMeGusta(id, true);
  }

  async quitarMeGusta(id: string, usuarioId: string) {
    await this.buscarActiva(id);
    const uid = new Types.ObjectId(usuarioId);

    const resultado = await this.publicacionModel.updateOne(
      { _id: id, meGusta: uid },
      { $pull: { meGusta: uid }, $inc: { cantidadMeGusta: -1 } },
    );
    if (resultado.modifiedCount === 0) {
      throw new ConflictException('No le habías dado me gusta a esta publicación');
    }
    await this.meGustaModel.deleteOne({
      publicacion: new Types.ObjectId(id),
      usuario: uid,
    });

    return this.estadoMeGusta(id, false);
  }

  async guardar(id: string, usuarioId: string) {
    await this.buscarActiva(id);
    const uid = new Types.ObjectId(usuarioId);

    const resultado = await this.publicacionModel.updateOne(
      { _id: id, guardadaPor: { $ne: uid } },
      { $push: { guardadaPor: uid }, $inc: { cantidadGuardados: 1 } },
    );
    if (resultado.modifiedCount === 0) {
      throw new ConflictException('Ya tenés guardada esta publicación');
    }

    return this.estadoGuardado(id, true);
  }

  async quitarGuardado(id: string, usuarioId: string) {
    await this.buscarActiva(id);
    const uid = new Types.ObjectId(usuarioId);

    const resultado = await this.publicacionModel.updateOne(
      { _id: id, guardadaPor: uid },
      { $pull: { guardadaPor: uid }, $inc: { cantidadGuardados: -1 } },
    );
    if (resultado.modifiedCount === 0) {
      throw new ConflictException('Esta publicación no estaba en tus guardados');
    }

    return this.estadoGuardado(id, false);
  }

  async listarGuardadas(query: PaginacionDto, usuarioActualId: string) {
    const filtro = {
      activa: true,
      guardadaPor: new Types.ObjectId(usuarioActualId),
    };

    const [publicaciones, total] = await Promise.all([
      this.publicacionModel
        .find(filtro)
        .sort({ createdAt: -1 })
        .skip(query.offset)
        .limit(query.limit)
        .populate('autor', CAMPOS_AUTOR)
        .lean(),
      this.publicacionModel.countDocuments(filtro),
    ]);

    return {
      publicaciones: publicaciones.map((p) => this.formatear(p, usuarioActualId)),
      total,
      offset: query.offset,
      limit: query.limit,
    };
  }

  async compartir(
    id: string,
    dto: CompartirPublicacionDto,
    usuarioId: string,
  ) {
    await this.buscarActiva(id);

    if (dto.usuario === usuarioId) {
      throw new BadRequestException(
        'No podés compartirte una publicación a vos mismo',
      );
    }

    const destino = await this.usuarioModel
      .findOne({ _id: dto.usuario, activo: true })
      .select('nombreUsuario');
    if (!destino) {
      throw new NotFoundException(
        'El usuario elegido no existe o está deshabilitado',
      );
    }

    const datos = {
      publicacion: new Types.ObjectId(id),
      de: new Types.ObjectId(usuarioId),
      para: new Types.ObjectId(dto.usuario),
    };

    const yaCompartida = await this.compartidoModel.findOne(datos);
    if (yaCompartida) {
      throw new ConflictException(
        'Ya compartiste esta publicación con ese usuario',
      );
    }

    await this.compartidoModel.create(datos);
    await this.publicacionModel.updateOne(
      { _id: id },
      { $inc: { cantidadCompartidos: 1 } },
    );

    return {
      mensaje: 'Publicación compartida con @' + destino.nombreUsuario,
    };
  }

  async listarCompartidasConmigo(
    query: PaginacionDto,
    usuarioActualId: string,
  ) {
    const etapasBase: PipelineStage[] = [
      { $match: { para: new Types.ObjectId(usuarioActualId) } },
      {
        $lookup: {
          from: this.publicacionModel.collection.name,
          localField: 'publicacion',
          foreignField: '_id',
          as: 'publicacion',
        },
      },
      { $unwind: '$publicacion' },
      { $match: { 'publicacion.activa': true } },
    ];

    const [datos, conteo] = await Promise.all([
      this.compartidoModel.aggregate([
        ...etapasBase,
        { $sort: { createdAt: -1 } },
        { $skip: query.offset },
        { $limit: query.limit },
        {
          $lookup: {
            from: this.usuarioModel.collection.name,
            localField: 'de',
            foreignField: '_id',
            as: 'compartidaPor',
          },
        },
        { $unwind: '$compartidaPor' },
        {
          $lookup: {
            from: this.usuarioModel.collection.name,
            localField: 'publicacion.autor',
            foreignField: '_id',
            as: 'autor',
          },
        },
        { $unwind: '$autor' },
        {
          $project: {
            _id: 0,
            fechaCompartida: '$createdAt',
            compartidaPor: this.datosDeUsuario('$compartidaPor'),
            publicacion: {
              $mergeObjects: [
                '$publicacion',
                { autor: this.datosDeUsuario('$autor') },
              ],
            },
          },
        },
      ]),
      this.compartidoModel.aggregate([...etapasBase, { $count: 'total' }]),
    ]);

    return {
      compartidas: datos.map((item) => ({
        fechaCompartida: item.fechaCompartida,
        compartidaPor: item.compartidaPor,
        publicacion: this.formatear(item.publicacion, usuarioActualId),
      })),
      total: conteo[0]?.total ?? 0,
      offset: query.offset,
      limit: query.limit,
    };
  }

  async buscarActiva(id: string): Promise<PublicacionDocument> {
    const publicacion = await this.publicacionModel.findOne({ _id: id, activa: true });
    if (!publicacion) {
      throw new NotFoundException('La publicación no existe o fue eliminada');
    }
    return publicacion;
  }

  async sumarComentario(id: string) {
    await this.publicacionModel.updateOne({ _id: id }, { $inc: { cantidadComentarios: 1 } });
  }

  private datosDeUsuario(prefijo: string) {
    return {
      _id: prefijo + '._id',
      nombre: prefijo + '.nombre',
      apellido: prefijo + '.apellido',
      nombreUsuario: prefijo + '.nombreUsuario',
      imagenPerfil: prefijo + '.imagenPerfil',
    };
  }

  private async estadoMeGusta(id: string, leDiMeGusta: boolean) {
    const publicacion = await this.publicacionModel.findById(id).select('cantidadMeGusta');
    return {
      cantidadMeGusta: publicacion?.cantidadMeGusta ?? 0,
      leDiMeGusta,
    };
  }

  private async estadoGuardado(id: string, laGuarde: boolean) {
    const publicacion = await this.publicacionModel
      .findById(id)
      .select('cantidadGuardados');
    return {
      cantidadGuardados: publicacion?.cantidadGuardados ?? 0,
      laGuarde,
    };
  }

  private formatear(publicacion: any, usuarioActualId: string) {
    const { meGusta, guardadaPor, activa, __v, ...resto } = publicacion;
    return {
      ...resto,
      leDiMeGusta: (meGusta ?? []).some(
        (id: Types.ObjectId) => id.toString() === usuarioActualId,
      ),
      laGuarde: (guardadaPor ?? []).some(
        (id: Types.ObjectId) => id.toString() === usuarioActualId,
      ),
    };
  }
}
