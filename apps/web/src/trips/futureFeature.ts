import { createContext, useContext } from 'react';
export type FutureFeature =
  | 'group'
  | 'invite'
  | 'import'
  | 'expenses'
  | 'reports'
  | 'saved'
  | 'preferences'
  | 'language'
  | 'assistant'
  | 'contact'
  | 'ordering';
export const FeatureContext = createContext<(feature: FutureFeature) => void>(() => {});
export const useFeatureNotice = () => useContext(FeatureContext);
