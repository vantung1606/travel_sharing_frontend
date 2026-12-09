/** Empty array is not a load error; aborted/null/non-array is. */
export function isPlacesCatalogFailure(result) {
  if (result == null) return true;
  if (result && result.ok === false) return true;
  if (Array.isArray(result)) return false;
  if (result && Array.isArray(result.items)) return false;
  return true;
}

export function shouldShowPlacesLoadError({ catalogError, remoteSearchError, hasRemoteQuery }) {
  if (hasRemoteQuery) return Boolean(remoteSearchError);
  return Boolean(catalogError);
}
