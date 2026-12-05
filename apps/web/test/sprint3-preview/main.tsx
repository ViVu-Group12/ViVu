import { createRoot } from 'react-dom/client';
import '@fontsource/playfair-display/600.css';
import '@fontsource/playfair-display/700.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '../../src/styles.css';
import '../../src/trips/trips.css';
import '../../src/trips/navigation.css';
import '../../src/trips/explore-figma.css';
import { Sprint3ExplorePreview } from './PreviewApp';

createRoot(document.getElementById('root')!).render(<Sprint3ExplorePreview />);
