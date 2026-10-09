// Built-in node lists. The wallet tries the nodes of the selected network in
// order and moves on when one does not answer.
export type NetworkId = 'mainnet' | 'testnet' | 'devnet';

export interface Network {
  id: NetworkId;
  name: string;
  nodes: string[]; // API base URLs, requests go to <node>?requestType=...
  explorer?: string;
}

export const NETWORKS: Record<NetworkId, Network> = {
  mainnet: {
    id: 'mainnet',
    name: 'Mainnet',
    nodes: ['https://apps.infinity-economics.io/api', 'https://apps2.infinity-economics.io/api'],
    explorer: 'https://apps.infinity-economics.io/blockexplorer',
  },
  testnet: {
    id: 'testnet',
    name: 'Testnet',
    nodes: ['https://apps-test.infinity-economics.io/api'],
    explorer: 'https://apps-test.infinity-economics.io/blockexplorer',
  },
  devnet: {
    id: 'devnet',
    name: 'Devnet (local)',
    nodes: ['http://localhost:9875/api'],
  },
};

export const DEFAULT_NETWORK: NetworkId = 'mainnet';
