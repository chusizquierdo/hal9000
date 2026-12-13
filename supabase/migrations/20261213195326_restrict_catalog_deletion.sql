-- Restrict only DELETE. Keep SELECT, INSERT and UPDATE unchanged so that
-- review submissions can still upsert catalogue metadata.
-- Restrictive policies are combined with AND, including with policies for ALL.
CREATE POLICY "Catalog deletion requires an administrator"
ON public.media_items
AS RESTRICTIVE
FOR DELETE
TO public
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles AS p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
  )
);
