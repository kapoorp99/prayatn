import { Paper, Box } from '@mui/material';
import { DataGrid, DataGridProps, GridColDef } from '@mui/x-data-grid';

export interface Column<T> {
  id: string;
  label: string;
  render?: (row: T) => React.ReactNode;
  align?: 'left' | 'right' | 'center';
}

interface CommonTableProps<T> extends Omit<DataGridProps, 'columns' | 'rows'> {
  columns: Column<T>[];
  rows: T[];
}

export function CommonTable<T extends { id?: string }>({
  columns,
  rows,
  ...dataGridProps
}: CommonTableProps<T>) {
  const gridColumns: GridColDef[] = columns.map((col) => ({
    field: col.id,
    headerName: col.label,
    flex: 1,
    minWidth: 150,
    align: col.align,
    headerAlign: col.align,
    renderCell: col.render
      ? (params) => col.render!(params.row as T)
      : undefined,
  }));

  return (
    <Box sx={{ width: '100%' }}>
      <Paper variant="outlined" sx={{ borderRadius: 2, width: '100%' }}>
        <DataGrid
          rows={rows ?? []}
          columns={gridColumns}
          autoHeight
          disableRowSelectionOnClick
          pageSizeOptions={[10, 20, 50]}
          {...dataGridProps}
        />
      </Paper>
    </Box>
  );
}
