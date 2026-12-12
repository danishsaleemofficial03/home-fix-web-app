export const normalize = (value) => {
  if (value?.toDate instanceof Function) return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalize(item)]));
  }
  return value;
};

export const documentData = (snapshot) => ({ id: snapshot.id, ...normalize(snapshot.data()) });
export const byNewest = (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
