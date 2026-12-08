'use client';

import { createContext, useContext } from 'react';

const WriteAccess = createContext(false);
export function DashboardAccess({ canWrite, children }) {
  return <WriteAccess.Provider value={canWrite}>{children}</WriteAccess.Provider>;
}
export function useDashboardWriteAccess() {
  return useContext(WriteAccess);
}
