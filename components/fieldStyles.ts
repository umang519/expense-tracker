// Shared look of the form fields inside bottom sheets.
export const FIELD =
  "h-12 w-full rounded-2xl bg-app-field px-3.5 text-[15px] placeholder:text-app-muted focus:outline-none focus:ring-2 focus:ring-app-accent";
// Same trick as the add-expense sheet: the invisible calendar icon covers the field.
export const DATE_FIELD = `${FIELD} relative [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:opacity-0`;
export const AMOUNT_FIELD =
  "h-16 w-full rounded-2xl bg-app-field px-3.5 text-3xl font-semibold tracking-[-0.02em] tabular-nums placeholder:text-app-muted focus:outline-none focus:ring-2 focus:ring-app-accent";
export const FIELD_LABEL = "mb-1 block text-[13px] text-app-muted";
export const FORM_ERROR = "rounded-2xl bg-app-danger-soft px-4 py-2.5 text-sm text-app-danger";
export const PRIMARY_BUTTON =
  "h-[3.25rem] w-full rounded-2xl bg-app-accent-fill text-[15px] font-semibold text-white disabled:opacity-60";
