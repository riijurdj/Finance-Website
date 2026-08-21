import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as documentsApi from '../api/documents.api';
import { QUERY_KEYS } from '../constants/queryKeys';

export const useDocuments = () =>
  useQuery({ queryKey: QUERY_KEYS.DOCUMENTS, queryFn: documentsApi.getDocuments });

function useInvalidateDocuments() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.DOCUMENTS });
}

export const useUploadDocument = () => {
  const invalidate = useInvalidateDocuments();
  return useMutation({ mutationFn: documentsApi.uploadDocument, onSuccess: invalidate });
};

// Triggers a browser download — nothing to cache, so this is a mutation
// rather than a query, same pattern as useSettings.js's useExportData.
export const useDownloadDocument = () =>
  useMutation({ mutationFn: ({ id, filename }) => documentsApi.downloadDocument(id, filename) });

export const useDeleteDocument = () => {
  const invalidate = useInvalidateDocuments();
  return useMutation({ mutationFn: documentsApi.deleteDocument, onSuccess: invalidate });
};
