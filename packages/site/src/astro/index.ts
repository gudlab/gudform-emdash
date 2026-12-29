import GudForm from "./GudForm.astro";

/** Key must match the Portable Text `_type` and `admin.portableTextBlocks[].type`. */
export const blockComponents = {
	gudform: GudForm,
};

export { GudForm };
