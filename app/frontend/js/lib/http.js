export async function requestJSON(url, options) {
  try {
    const response = await fetch(url, options);
    const data = await response.json();
    if (!response.ok) {
      return [null, new Error(data?.error || `HTTP ${response.status}`)];
    }
    return [data, null];
  } catch (error) {
    return [null, error];
  }
}
