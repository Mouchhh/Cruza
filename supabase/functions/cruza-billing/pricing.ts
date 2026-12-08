export function amountInCents(offer: string, cadence: string, seats: number): number {
  if (cadence !== "month" && cadence !== "year") throw new Error("Cadence invalide");
  if (offer === "educateur" && seats === 1) return cadence === "year" ? 7900 : 800;
  if (offer !== "club" || !Number.isInteger(seats) || seats < 3 || seats > 100) {
    throw new Error("Nombre de places invalide");
  }
  const monthly = 1500 + Math.min(seats - 3, 5) * 400 + Math.max(seats - 8, 0) * 300;
  return cadence === "year" ? monthly * 10 : monthly;
}
