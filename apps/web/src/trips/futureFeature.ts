import { createContext, useContext } from 'react';
export type FutureFeature = 'group' | 'reviews' | 'saved' | 'contact' | 'ordering';
export const FeatureContext = createContext<(feature: FutureFeature) => void>(() => {});
export const useFeatureNotice = () => useContext(FeatureContext);
