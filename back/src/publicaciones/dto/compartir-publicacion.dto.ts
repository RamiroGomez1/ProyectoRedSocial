import { IsMongoId, IsNotEmpty } from 'class-validator';

export class CompartirPublicacionDto {
  @IsNotEmpty({ message: 'Tenés que elegir un usuario' })
  @IsMongoId({ message: 'El usuario elegido no es válido' })
  usuario: string;
}
