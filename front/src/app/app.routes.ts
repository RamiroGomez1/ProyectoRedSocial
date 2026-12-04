import { Routes } from '@angular/router';
import { Login } from './pages/login/login';
import { Registro } from './pages/registro/registro';
import { Publicaciones } from './pages/publicaciones/publicaciones';
import { DetallePublicacion } from './pages/detalle-publicacion/detalle-publicacion';
import { Guardados } from './pages/guardados/guardados';
import { Compartidos } from './pages/compartidos/compartidos';
import { MiPerfil } from './pages/mi-perfil/mi-perfil';
import { Perfil } from './pages/perfil/perfil';
import { EditarPerfil } from './pages/editar-perfil/editar-perfil';
import { DashboardUsuarios } from './pages/dashboard-usuarios/dashboard-usuarios';
import { DashboardEstadisticas } from './pages/dashboard-estadisticas/dashboard-estadisticas';
import { authGuard, invitadoGuard } from './guards/auth.guard';
import { adminGuard } from './guards/admin.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'publicaciones', pathMatch: 'full' },
  {
    path: 'login',
    component: Login,
    canActivate: [invitadoGuard],
    title: 'Iniciar sesión · Red Social',
  },
  {
    path: 'registro',
    component: Registro,
    canActivate: [invitadoGuard],
    title: 'Crear cuenta · Red Social',
  },
  {
    path: 'publicaciones',
    component: Publicaciones,
    canActivate: [authGuard],
    title: 'Publicaciones · Red Social',
  },
  {
    path: 'guardados',
    component: Guardados,
    canActivate: [authGuard],
    title: 'Guardados · Red Social',
  },
  {
    path: 'compartidos',
    component: Compartidos,
    canActivate: [authGuard],
    title: 'Compartidas conmigo · Red Social',
  },
  {
    path: 'publicaciones/:id',
    component: DetallePublicacion,
    canActivate: [authGuard],
    title: 'Publicación · Red Social',
  },
  {
    path: 'mi-perfil',
    component: MiPerfil,
    canActivate: [authGuard],
    title: 'Mi perfil · Red Social',
  },
  {
    path: 'perfil/:id',
    component: Perfil,
    canActivate: [authGuard],
    title: 'Perfil · Red Social',
  },
  {
    path: 'editar-perfil',
    component: EditarPerfil,
    canActivate: [authGuard],
    title: 'Editar perfil · Red Social',
  },
  {
    path: 'dashboard',
    canActivate: [adminGuard],
    children: [
      { path: '', redirectTo: 'usuarios', pathMatch: 'full' },
      {
        path: 'usuarios',
        component: DashboardUsuarios,
        title: 'Usuarios · Red Social',
      },
      {
        path: 'estadisticas',
        component: DashboardEstadisticas,
        title: 'Estadísticas · Red Social',
      },
    ],
  },
  { path: '**', redirectTo: 'publicaciones' },
];
