const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api";

type ApiResponse<T = any> = {
  data: T;
};

async function request<T = any>(
  endpoint: string,
  method: string = "GET",
  body?: unknown
): Promise<ApiResponse<T>> {
  try {
    const response = await fetch(`${BASE_URL}${endpoint}`, {
      method,
      headers: {
        "Content-Type": "application/json",
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });

    const contentType = response.headers.get("content-type");

    const data = contentType?.includes("application/json")
      ? await response.json()
      : await response.text();

    if (!response.ok) {
      const message =
        typeof data === "object" && data !== null
          ? data.message || data.error || "Something went wrong"
          : data || "Something went wrong";

      // Keep the response body, so callers can read data.conflicts
      throw Object.assign(new Error(message), { response: { data } });
    }

    return { data };
  } catch (error) {
    if (error instanceof Error) {
      console.error("API Error:", error.message);
    }

    throw error;
  }
}

const api = {
  get: <T = any>(endpoint: string) => request<T>(endpoint, "GET"),
  post: <T = any>(endpoint: string, data?: unknown) =>
    request<T>(endpoint, "POST", data),
  put: <T = any>(endpoint: string, data?: unknown) =>
    request<T>(endpoint, "PUT", data),
  patch: <T = any>(endpoint: string, data?: unknown) =>
    request<T>(endpoint, "PATCH", data),
  delete: <T = any>(endpoint: string) => request<T>(endpoint, "DELETE"),
};

const crud = (path: string) => ({
  getAll: () => api.get(path),
  create: (data: Record<string, unknown>) => api.post(path, data),
  update: (id: string, data: Record<string, unknown>) =>
    api.put(`${path}/${id}`, data),
  delete: (id: string) => api.delete(`${path}/${id}`),
});

// EMPLOYEES
export const employeeAPI = {
  ...crud("/employees"),
  getById: (id: string) => api.get(`/employees/${id}`),
};

// RESOURCES: BRANDS, PROCESSES, PODS, ETC.
export const resourceAPI = {
  getAll: (type: string) => api.get(`/resources/${type}`),
  create: (type: string, data: Record<string, unknown>) =>
    api.post(`/resources/${type}`, data),
  update: (type: string, id: string, data: Record<string, unknown>) =>
    api.put(`/resources/${type}/${id}`, data),
  delete: (type: string, id: string) =>
    api.delete(`/resources/${type}/${id}`),
};

export const assignmentAPI = crud("/resources/assignments");
export const leaveAPI = crud("/leaves");
export const workingRuleAPI = crud("/working-rules");
export const holidayAPI = {
  ...crud("/holidays"),
  compOffs: () => api.get("/holidays/comp-offs"),
};

// ROSTERS
export const rosterAPI = {
  getAll: () => api.get("/rosters"),
  getById: (id: string) => api.get(`/rosters/${id}`),
  generate: (month: string) => api.post("/rosters/generate", { month }),
  updateEntry: (id: string, change: Record<string, unknown>) =>
    api.patch(`/rosters/${id}/entries`, change),
  validate: (id: string) => api.post(`/rosters/${id}/validate`),
  coverage: (id: string) => api.get(`/rosters/${id}/coverage`),
  publish: (id: string) => api.post(`/rosters/${id}/publish`),
};

export default api;