import restaurants from '../data/clients/restaurants.json';
import butchers from '../data/clients/butchers.json';
import parrillas from '../data/clients/parrillas.json';

export interface Client {
  id: string;
  name: string;
  category: string;
  neighborhood: string;
  image: string;
  description: string;
  logo?: boolean;
  address?: string;
  locations?: string[];
  sources?: string[];
}

export interface ClientGroup {
  id: string;
  title: string;
  clients: Client[];
}

const groups: ClientGroup[] = [
  { id: 'parrillas', title: 'Parrillas', clients: parrillas },
  { id: 'restaurants', title: 'Restaurantes', clients: restaurants },
  { id: 'butchers', title: 'Carnicerías', clients: butchers },
];

export const clientGroups: ClientGroup[] = groups.filter((group) => group.clients.length > 0);
