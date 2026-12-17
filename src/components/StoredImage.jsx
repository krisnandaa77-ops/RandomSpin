import React from 'react';
import { useMedia } from '../hooks/useMedia';

// <img> for an upload reference ('idb:...') as well as plain URLs. Shows `fallback` when missing.
const StoredImage = ({ src, alt = '', fallback = null, ...props }) => {
  const media = useMedia(src);
  if (media === undefined) return null;
  return media ? <img src={media.url} alt={alt} {...props} /> : fallback;
};

export default StoredImage;
