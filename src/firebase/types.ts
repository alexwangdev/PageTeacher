export type ProductStatus = 'ok' | 'not_configured' | 'error';

export interface FirebaseStatus {
  uid: string;
  products: {
    auth: ProductStatus;
    appCheck: ProductStatus;
    firestore: ProductStatus;
    storage: ProductStatus;
    remoteConfig: ProductStatus;
  };
  notes: string[];
}
