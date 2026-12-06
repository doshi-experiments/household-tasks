import React from 'react';
import {Alert as AlertRoot, AlertAction, AlertDescription, AlertTitle, Checkbox, Dialog, DialogClose, DialogBody, DialogContent, DialogDescription,
  DialogFooter, DialogTitle, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, Empty,
  EmptyContent, EmptyDescription, EmptyTitle, Field, FieldDescription, FieldError, FieldLabel, Input} from '@doshi-experiments/design-system/ui';

// The few shared compositions this app repeats, written once over the design system's /ui
// parts. They add no look of their own: each draws what the /ui parts draw.

/** A message: tone, an optional title, the text, and optional actions beside it. */
export function Notice({tone = 'info', title, actions, children, ...props}) {
  return <AlertRoot tone={tone} {...props}>
    {title && <AlertTitle>{title}</AlertTitle>}
    {children && <AlertDescription>{children}</AlertDescription>}
    {actions && <AlertAction>{actions}</AlertAction>}
  </AlertRoot>;
}

export function EmptyState({title, description, actions}) {
  return <Empty>
    <EmptyTitle>{title}</EmptyTitle>
    {description && <EmptyDescription>{description}</EmptyDescription>}
    {actions && <EmptyContent>{actions}</EmptyContent>}
  </Empty>;
}

/** A labelled text input with a hint or an error under it. */
export function TextField({label, value, onValueChange, hint, error, className, onChange, ...props}) {
  const id = React.useId();
  const described = (hint || error) ? `${id}-description` : undefined;
  return <Field className={className}>
    <FieldLabel htmlFor={id}>{label}</FieldLabel>
    <Input {...props} id={id} value={value} aria-invalid={error ? true : undefined} aria-describedby={described}
      onChange={event => {onValueChange?.(event.target.value); onChange?.(event);}}/>
    {error ? <FieldError id={described}>{error}</FieldError> : hint && <FieldDescription id={described}>{hint}</FieldDescription>}
  </Field>;
}

/** A checkbox whose whole row is the label, with a hint under its text. */
export function CheckboxField({label, checked, onCheckedChange, hint, disabled}) {
  const id = React.useId();
  return <Field orientation="choice">
    <FieldLabel variant="choice">
      <Checkbox checked={checked} disabled={disabled} onCheckedChange={onCheckedChange} aria-describedby={hint ? `${id}-hint` : undefined}/>
      <span>{label}</span>
    </FieldLabel>
    {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
  </Field>;
}

/** A dialog with a title, a description, its content, Cancel and the given actions. */
export function FormDialog({open, onOpenChange, title, description, actions, closeLabel = 'Cancel', children}) {
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent>
      <DialogTitle>{title}</DialogTitle>
      {description && <DialogDescription>{description}</DialogDescription>}
      <DialogBody>{children}</DialogBody>
      <DialogFooter><DialogClose>{closeLabel}</DialogClose>{actions}</DialogFooter>
    </DialogContent>
  </Dialog>;
}

/** A button that opens a menu of actions. items: {key, label, onSelect, disabled} or 'separator'. */
export function MenuButton({label, items, size, disabled, loading}) {
  return <DropdownMenu>
    <DropdownMenuTrigger size={size} disabled={disabled} loading={loading}>{label}</DropdownMenuTrigger>
    <DropdownMenuContent>
      {items.map((item, index) => item === 'separator'
        ? <DropdownMenuSeparator key={`separator-${index}`}/>
        : <DropdownMenuItem key={item.key ?? item.label} disabled={item.disabled} onClick={item.onSelect}>{item.label}</DropdownMenuItem>)}
    </DropdownMenuContent>
  </DropdownMenu>;
}
