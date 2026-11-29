// No NetInfo module in this build: report online; requests that need the network fail with
// their own error and the UI shows it.
export const isOnline = () => true;
export const useOnline = () => true;
