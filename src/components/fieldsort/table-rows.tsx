import {cn} from '@/lib/sodium/utils';
import {cellClassName, rowClassName} from '@/components/sodium/ui/table';

// Body rows built from Sodium's own row and cell recipes on native elements, so a row can carry a fill (a child row's
// panel, a failing row's tint) and its sticky cells can inherit it; TableRow and TableCell keep their fill fixed.

export function Row({fill = 'page', className, ...props}: React.ComponentProps<'tr'> & {fill?: 'page' | 'panel' | 'fail'}) {
  return <tr
    data-slot="table-row"
    className={cn(rowClassName, fill === 'panel' ? 'bg-panel' : fill === 'fail' ? 'bg-fail-tint' : 'bg-page', className)}
    {...props}
  />;
}

export function Cell({mono, numeric, className, ...props}: React.ComponentProps<'td'> & {mono?: boolean; numeric?: boolean}) {
  return <td data-slot="table-cell" className={cn(cellClassName, (mono || numeric) && 'type-code', numeric && 'text-end', className)} {...props}/>;
}
