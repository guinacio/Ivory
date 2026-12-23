import { signal } from '@preact/signals';
import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { Controller } from '../app/controller.ts';
import type { StageHost } from './stageHost.ts';

export type DialogName = 'rules' | 'scores' | 'settings' | 'menu';

export const openDialog = signal<DialogName | null>(null);

interface Services {
  controller: Controller;
  host: StageHost;
}

export const ServicesContext = createContext<Services | null>(null);

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) throw new Error('ServicesContext is missing');
  return services;
}
