import { Type } from 'class-transformer';
import { IsIn, IsInt, IsMongoId, IsOptional, Max, Min } from 'class-validator';

export type OrdenPublicaciones =
  | 'fecha'
  | 'meGusta'
  | 'guardados'
  | 'compartidos';

export class ListarPublicacionesDto {
  @IsOptional()
  @IsIn(['fecha', 'meGusta', 'guardados', 'compartidos'], {
    message:
      'El orden debe ser "fecha", "meGusta", "guardados" o "compartidos"',
  })
  orden: OrdenPublicaciones = 'fecha';

  @IsOptional()
  @IsMongoId({ message: 'El usuario no es un id válido' })
  usuario?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset: number = 0;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 10;
}
