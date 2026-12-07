import { useState, useCallback } from 'react';
import toast from 'react-hot-toast';

/**
 * Generic hook for async data fetching with loading/error state
 */
const useAsync = (asyncFn) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const execute = useCallback(
    async (...args) => {
      setLoading(true);
      setError(null);
      try {
        const result = await asyncFn(...args);
        setData(result);
        return result;
      } catch (err) {
        const message = err.response?.data?.message || err.message || 'An error occurred.';
        setError(message);
        toast.error(message);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [asyncFn]
  );

  return { data, loading, error, execute };
};

export default useAsync;
