import { createContext, useContext } from 'react';
export type FutureFeature =
  | 'group'
  | 'import'
  | 'expenses'
  | 'reviews'
  | 'saved'
  | 'preferences'
  | 'language'
  | 'assistant'
  | 'contact'
  | 'ordering';
export const FeatureContext = createContext<(feature: FutureFeature) => void>(() => {});
export const useFeatureNotice = () => useContext(FeatureContext);
