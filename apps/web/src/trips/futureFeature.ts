import { createContext, useContext } from 'react';
export type FutureFeature = 'group' | 'import' | 'expenses' | 'saved' | 'assistant' | 'ordering';
export const FeatureContext = createContext<(feature: FutureFeature) => void>(() => {});
export const useFeatureNotice = () => useContext(FeatureContext);
