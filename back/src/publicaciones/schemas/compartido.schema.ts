import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { Usuario } from '../../usuarios/schemas/usuario.schema';
import { Publicacion } from './publicacion.schema';

export type CompartidoDocument = HydratedDocument<Compartido>;

@Schema({ timestamps: true })
export class Compartido {
  @Prop({
    type: Types.ObjectId,
    ref: Publicacion.name,
    required: true,
    index: true,
  })
  publicacion: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: Usuario.name, required: true })
  de: Types.ObjectId;

  @Prop({
    type: Types.ObjectId,
    ref: Usuario.name,
    required: true,
    index: true,
  })
  para: Types.ObjectId;
}

export const CompartidoSchema = SchemaFactory.createForClass(Compartido);

CompartidoSchema.index({ publicacion: 1, de: 1, para: 1 }, { unique: true });
