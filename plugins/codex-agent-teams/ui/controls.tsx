import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cva } from 'class-variance-authority'
import { clsx } from 'clsx'
import * as Tooltip from '@radix-ui/react-tooltip'
import * as Tabs from '@radix-ui/react-tabs'
import * as Select from '@radix-ui/react-select'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'
const variants = cva('button', { variants: { variant: { default: 'button-primary', outline: 'button-outline', ghost: 'button-ghost' } }, defaultVariants: { variant: 'default' } })
export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'default' | 'outline' | 'ghost' }>(function Button({ className, variant, ...props }, ref) { return <button ref={ref} className={clsx(variants({ variant }), className)} {...props} /> })
export function Tip({ label, children }: { label: string; children: React.ReactNode }) { return <Tooltip.Root><Tooltip.Trigger asChild>{children}</Tooltip.Trigger><Tooltip.Portal><Tooltip.Content className="tooltip" side="top" sideOffset={6} collisionPadding={8} hideWhenDetached>{label}<Tooltip.Arrow /></Tooltip.Content></Tooltip.Portal></Tooltip.Root> }
export function SessionSelect({value,disabled,onChange,options}:{value:string;disabled:boolean;onChange:(value:string)=>void;options:{value:string;label:string}[]}) {
  return <Select.Root value={value} onValueChange={onChange} disabled={disabled}>
    <Select.Trigger className="session-select" aria-label="观测会话"><Select.Value placeholder="选择一个已观测会话"/><Select.Icon><ChevronDown size={13}/></Select.Icon></Select.Trigger>
    <Select.Portal><Select.Content className="select-content" position="popper" sideOffset={5} collisionPadding={8}>
      <Select.ScrollUpButton className="select-scroll"><ChevronUp size={13}/></Select.ScrollUpButton>
      <Select.Viewport>{options.map(option=><Select.Item key={option.value} value={option.value} className="select-item"><Select.ItemText>{option.label}</Select.ItemText><Select.ItemIndicator><Check size={13}/></Select.ItemIndicator></Select.Item>)}</Select.Viewport>
      <Select.ScrollDownButton className="select-scroll"><ChevronDown size={13}/></Select.ScrollDownButton>
    </Select.Content></Select.Portal>
  </Select.Root>
}
export { Select, Tabs, Tooltip }
