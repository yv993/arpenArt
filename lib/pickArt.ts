/** The event «Choose this postcard» sends from PaperTheatre, at the foot of
 *  /shop/postcards, with an illustration's id as its detail. CategoryView on
 *  the same page listens and makes that illustration the buyer's choice.
 *  Its own file so neither component has to import the other. */
export const PICK_ART = "ap:pick-art";
