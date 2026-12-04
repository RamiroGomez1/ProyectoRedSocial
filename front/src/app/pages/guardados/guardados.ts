import {
  Component,
  OnInit,
  WritableSignal,
  computed,
  inject,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { PostCard } from '../../components/post-card/post-card';
import { CompartirModal } from '../../components/compartir-modal/compartir-modal';
import { ModalService } from '../../services/modal.service';
import { AuthService, mensajeDeError } from '../../services/auth.service';
import { PublicacionesService } from '../../services/publicaciones.service';
import { Publicacion } from '../../models/publicacion';

@Component({
  selector: 'app-guardados',
  imports: [PostCard, CompartirModal, RouterLink],
  templateUrl: './guardados.html',
  styleUrl: './guardados.css',
})
export class Guardados implements OnInit {
  private modal = inject(ModalService);
  private publicacionesService = inject(PublicacionesService);
  protected auth = inject(AuthService);

  protected readonly porTanda = 5;

  protected publicaciones = signal<Publicacion[]>([]);
  protected total = signal(0);
  protected cargando = signal(true);
  protected cargandoMas = signal(false);
  protected errorCarga = signal<string | null>(null);
  protected meGustaEnProceso = signal<Set<string>>(new Set());
  protected guardadoEnProceso = signal<Set<string>>(new Set());
  protected compartiendo = signal<Publicacion | null>(null);

  protected quedan = computed(
    () => this.publicaciones().length < this.total(),
  );

  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.cargando.set(true);
    this.errorCarga.set(null);

    this.publicacionesService.listarGuardadas(0, this.porTanda).subscribe({
      next: (res) => {
        this.publicaciones.set(res.publicaciones);
        this.total.set(res.total);
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        this.errorCarga.set(mensajeDeError(err));
      },
    });
  }

  cargarMas() {
    if (this.cargandoMas() || !this.quedan()) return;
    this.cargandoMas.set(true);

    this.publicacionesService
      .listarGuardadas(this.publicaciones().length, this.porTanda)
      .subscribe({
        next: (res) => {
          this.publicaciones.update((lista) => {
            const yaEstan = new Set(lista.map((p) => p._id));
            return [
              ...lista,
              ...res.publicaciones.filter((p) => !yaEstan.has(p._id)),
            ];
          });
          this.total.set(res.total);
          this.cargandoMas.set(false);
        },
        error: (err: HttpErrorResponse) => {
          this.cargandoMas.set(false);
          this.modal.error('No pudimos traer más publicaciones', mensajeDeError(err));
        },
      });
  }

  alternarMeGusta(post: Publicacion) {
    if (this.meGustaEnProceso().has(post._id)) return;
    this.marcar(this.meGustaEnProceso, post._id, true);

    const peticion = post.leDiMeGusta
      ? this.publicacionesService.quitarMeGusta(post._id)
      : this.publicacionesService.darMeGusta(post._id);

    peticion.subscribe({
      next: (res) => {
        this.publicaciones.update((lista) =>
          lista.map((p) => (p._id === post._id ? { ...p, ...res } : p)),
        );
        this.marcar(this.meGustaEnProceso, post._id, false);
      },
      error: (err: HttpErrorResponse) => {
        this.marcar(this.meGustaEnProceso, post._id, false);
        this.modal.error('No se pudo actualizar el me gusta', mensajeDeError(err));
      },
    });
  }

  quitarDeGuardados(post: Publicacion) {
    if (this.guardadoEnProceso().has(post._id)) return;
    this.marcar(this.guardadoEnProceso, post._id, true);

    this.publicacionesService.quitarGuardado(post._id).subscribe({
      next: () => {
        this.marcar(this.guardadoEnProceso, post._id, false);
        this.publicaciones.update((lista) =>
          lista.filter((p) => p._id !== post._id),
        );
        this.total.update((cantidad) => Math.max(0, cantidad - 1));
      },
      error: (err: HttpErrorResponse) => {
        this.marcar(this.guardadoEnProceso, post._id, false);
        this.modal.error('No se pudo quitar de guardados', mensajeDeError(err));
      },
    });
  }

  abrirCompartir(post: Publicacion) {
    this.compartiendo.set(post);
  }

  sumarCompartido() {
    const post = this.compartiendo();
    if (!post) return;

    this.publicaciones.update((lista) =>
      lista.map((p) =>
        p._id === post._id
          ? { ...p, cantidadCompartidos: p.cantidadCompartidos + 1 }
          : p,
      ),
    );
  }

  eliminar(post: Publicacion) {
    this.modal.confirmar(
      '¿Eliminar publicación?',
      `"${post.titulo}" dejará de estar visible para todos.`,
      () => {
        this.publicacionesService.eliminar(post._id).subscribe({
          next: () => {
            this.publicaciones.update((lista) =>
              lista.filter((p) => p._id !== post._id),
            );
            this.total.update((cantidad) => Math.max(0, cantidad - 1));
            this.modal.exito('Listo', 'La publicación fue eliminada.');
          },
          error: (err: HttpErrorResponse) =>
            this.modal.error('No se pudo eliminar', mensajeDeError(err)),
        });
      },
      'Eliminar',
    );
  }

  puedeEliminar(post: Publicacion): boolean {
    return post.autor._id === this.auth.usuario()?._id || this.auth.esAdmin();
  }

  private marcar(
    conjunto: WritableSignal<Set<string>>,
    id: string,
    valor: boolean,
  ) {
    conjunto.update((actual) => {
      const nuevo = new Set(actual);
      if (valor) nuevo.add(id);
      else nuevo.delete(id);
      return nuevo;
    });
  }
}
