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
import { Avatar } from '../../components/avatar/avatar';
import { TiempoRelativoPipe } from '../../pipes/tiempo-relativo.pipe';
import { ModalService } from '../../services/modal.service';
import { AuthService, mensajeDeError } from '../../services/auth.service';
import { PublicacionesService } from '../../services/publicaciones.service';
import { Publicacion, PublicacionCompartida } from '../../models/publicacion';

@Component({
  selector: 'app-compartidos',
  imports: [PostCard, CompartirModal, Avatar, TiempoRelativoPipe, RouterLink],
  templateUrl: './compartidos.html',
  styleUrl: './compartidos.css',
})
export class Compartidos implements OnInit {
  private modal = inject(ModalService);
  private publicacionesService = inject(PublicacionesService);
  protected auth = inject(AuthService);

  protected readonly porTanda = 5;

  protected compartidas = signal<PublicacionCompartida[]>([]);
  protected total = signal(0);
  protected cargando = signal(true);
  protected cargandoMas = signal(false);
  protected errorCarga = signal<string | null>(null);
  protected meGustaEnProceso = signal<Set<string>>(new Set());
  protected guardadoEnProceso = signal<Set<string>>(new Set());
  protected compartiendo = signal<Publicacion | null>(null);

  protected quedan = computed(() => this.compartidas().length < this.total());

  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.cargando.set(true);
    this.errorCarga.set(null);

    this.publicacionesService.listarCompartidas(0, this.porTanda).subscribe({
      next: (res) => {
        this.compartidas.set(res.compartidas);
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
      .listarCompartidas(this.compartidas().length, this.porTanda)
      .subscribe({
        next: (res) => {
          this.compartidas.update((lista) => [...lista, ...res.compartidas]);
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
        this.actualizar(post._id, res);
        this.marcar(this.meGustaEnProceso, post._id, false);
      },
      error: (err: HttpErrorResponse) => {
        this.marcar(this.meGustaEnProceso, post._id, false);
        this.modal.error('No se pudo actualizar el me gusta', mensajeDeError(err));
      },
    });
  }

  alternarGuardado(post: Publicacion) {
    if (this.guardadoEnProceso().has(post._id)) return;
    this.marcar(this.guardadoEnProceso, post._id, true);

    this.publicacionesService.alternarGuardado(post).subscribe({
      next: (res) => {
        this.actualizar(post._id, res);
        this.marcar(this.guardadoEnProceso, post._id, false);
      },
      error: (err: HttpErrorResponse) => {
        this.marcar(this.guardadoEnProceso, post._id, false);
        this.modal.error('No se pudo actualizar el guardado', mensajeDeError(err));
      },
    });
  }

  abrirCompartir(post: Publicacion) {
    this.compartiendo.set(post);
  }

  sumarCompartido() {
    const post = this.compartiendo();
    if (!post) return;
    this.actualizar(post._id, {
      cantidadCompartidos: post.cantidadCompartidos + 1,
    });
  }

  eliminar(post: Publicacion) {
    this.modal.confirmar(
      '¿Eliminar publicación?',
      `"${post.titulo}" dejará de estar visible para todos.`,
      () => {
        this.publicacionesService.eliminar(post._id).subscribe({
          next: () => {
            this.compartidas.update((lista) =>
              lista.filter((item) => item.publicacion._id !== post._id),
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

  private actualizar(id: string, cambios: Partial<Publicacion>) {
    this.compartidas.update((lista) =>
      lista.map((item) =>
        item.publicacion._id === id
          ? { ...item, publicacion: { ...item.publicacion, ...cambios } }
          : item,
      ),
    );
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
