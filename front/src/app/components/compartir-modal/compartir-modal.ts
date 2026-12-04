import {
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Avatar } from '../avatar/avatar';
import { ModalService } from '../../services/modal.service';
import { UsuariosService } from '../../services/usuarios.service';
import { PublicacionesService } from '../../services/publicaciones.service';
import { mensajeDeError } from '../../services/auth.service';
import { Publicacion } from '../../models/publicacion';
import { ResumenUsuario } from '../../models/usuario';

@Component({
  selector: 'app-compartir-modal',
  imports: [Avatar],
  templateUrl: './compartir-modal.html',
  styleUrl: './compartir-modal.css',
})
export class CompartirModal implements OnInit {
  private usuariosService = inject(UsuariosService);
  private publicacionesService = inject(PublicacionesService);
  private modal = inject(ModalService);

  publicacion = input.required<Publicacion>();

  cerrar = output<void>();
  compartida = output<void>();

  protected usuarios = signal<ResumenUsuario[]>([]);
  protected busqueda = signal('');
  protected elegido = signal<string | null>(null);
  protected cargando = signal(true);
  protected enviando = signal(false);
  protected error = signal<string | null>(null);

  protected filtrados = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    if (!texto) return this.usuarios();
    return this.usuarios().filter((usuario) =>
      `${usuario.nombre} ${usuario.apellido} ${usuario.nombreUsuario}`
        .toLowerCase()
        .includes(texto),
    );
  });

  ngOnInit() {
    this.cargarUsuarios();
  }

  cargarUsuarios() {
    this.cargando.set(true);
    this.error.set(null);

    this.usuariosService.paraCompartir().subscribe({
      next: (res) => {
        this.usuarios.set(res.usuarios);
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        this.error.set(mensajeDeError(err));
      },
    });
  }

  filtrar(evento: Event) {
    this.busqueda.set((evento.target as HTMLInputElement).value);
  }

  elegir(id: string) {
    this.elegido.set(this.elegido() === id ? null : id);
  }

  enviar() {
    const destino = this.elegido();
    if (!destino || this.enviando()) return;

    this.enviando.set(true);
    this.error.set(null);

    this.publicacionesService
      .compartir(this.publicacion()._id, destino)
      .subscribe({
        next: (res) => {
          this.enviando.set(false);
          this.compartida.emit();
          this.cerrar.emit();
          this.modal.exito('Publicación compartida', res.mensaje);
        },
        error: (err: HttpErrorResponse) => {
          this.enviando.set(false);
          this.error.set(mensajeDeError(err));
        },
      });
  }
}
