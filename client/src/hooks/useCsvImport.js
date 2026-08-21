import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as csvImportApi from '../api/csvImport.api';

export const usePreviewCsvImport = () =>
  useMutation({ mutationFn: csvImportApi.previewCsvImport });

export const useImportCsv = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ file, mapping }) => csvImportApi.importCsv(file, mapping),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'summary'] });
    },
  });
};
