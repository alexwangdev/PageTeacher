// Network status contract. Web: navigator.onLine + online/offline events. Android: no network
// listener is installed in this build, so it reports online and lets requests fail normally.
export declare function isOnline(): boolean;
export declare function useOnline(): boolean;
