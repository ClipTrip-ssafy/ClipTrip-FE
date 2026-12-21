import { createRouter, createWebHistory } from 'vue-router'
import HomeView from './views/HomeView.vue'

export const router = createRouter({
  history: createWebHistory(),
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
  routes: [
    { path: '/', name: 'home', component: HomeView, meta: { nav: 'home' } },
    {
      path: '/library',
      name: 'library',
      component: () => import('./views/LibraryView.vue'),
      meta: { nav: 'home' },
    },
    {
      path: '/trips',
      name: 'trips',
      component: () => import('./views/TripsView.vue'),
      meta: { nav: 'trips' },
    },
    {
      path: '/trips/:tripId',
      name: 'trip',
      component: () => import('./views/TripDetailView.vue'),
      meta: { nav: 'trips' },
    },
    {
      path: '/bookmarks',
      name: 'bookmarks',
      component: () => import('./views/BookmarksView.vue'),
      meta: { nav: 'bookmarks' },
    },
    {
      path: '/map',
      name: 'map',
      component: () => import('./views/MapView.vue'),
      meta: { nav: 'map', fullBleed: true },
    },
    {
      path: '/auth/callback',
      name: 'auth-callback',
      component: () => import('./views/AuthCallbackView.vue'),
    },
    { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('./views/NotFoundView.vue') },
  ],
})
