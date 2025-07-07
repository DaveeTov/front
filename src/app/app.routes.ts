import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: '/auth/login',
    pathMatch: 'full'
  },
  {
    path: 'auth',
    loadChildren: () =>
      import('./pages/auth/auth.routes').then((m) => m.AUTH_ROUTES)
  },
  {
    path: 'tasks',
    loadComponent: () =>
      import('./pages/tasks/task-list/task-list.component').then((m) => m.TaskListComponent)
  },
 
  {
  path: '**',
  loadComponent: () =>
    import('./pages/not-found/not-found.component').then(m => m.NotFoundComponent)
}

  
];
