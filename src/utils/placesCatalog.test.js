import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isPlacesCatalogFailure, shouldShowPlacesLoadError } from './placesCatalog.js';

describe('isPlacesCatalogFailure', () => {
  it('treats null/undefined as failure, not an empty catalog', () => {
    assert.equal(isPlacesCatalogFailure(null), true);
    assert.equal(isPlacesCatalogFailure(undefined), true);
  });

  it('treats a successful empty array as not a failure', () => {
    assert.equal(isPlacesCatalogFailure([]), false);
    assert.equal(isPlacesCatalogFailure({ items: [] }), false);
  });
});

describe('shouldShowPlacesLoadError', () => {
  it('uses catalogError for the initial unfiltered catalog', () => {
    assert.equal(shouldShowPlacesLoadError({ catalogError: true, remoteSearchError: false, hasRemoteQuery: false }), true);
    assert.equal(shouldShowPlacesLoadError({ catalogError: false, remoteSearchError: true, hasRemoteQuery: false }), false);
  });

  it('uses remoteSearchError only when a keyword or city query is active', () => {
    assert.equal(shouldShowPlacesLoadError({ catalogError: false, remoteSearchError: true, hasRemoteQuery: true }), true);
  });
});
