import { useState, useEffect, useCallback } from 'react';

/**
 * Pagination hook
 * @param {Function} fetchFn - function(page, filters) => Promise<{data, total, pages}>
 * @param {Object} initialFilters
 */
const usePagination = (fetchFn, initialFilters = {}) => {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(initialFilters);
  const [data, setData] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchFn({ page, ...filters });
      setData(result.data || []);
      setTotal(result.total || 0);
      setPages(result.pages || 1);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load data.');
    } finally {
      setLoading(false);
    }
  }, [fetchFn, page, filters]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  const updateFilters = (newFilters) => {
    setFilters(newFilters);
    setPage(1);
  };

  return {
    data,
    total,
    pages,
    page,
    setPage,
    filters,
    updateFilters,
    loading,
    error,
    refresh: fetch,
  };
};

export default usePagination;
