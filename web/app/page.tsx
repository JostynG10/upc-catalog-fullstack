import { redirect } from "next/navigation";

/** La raíz lleva al catálogo; si no hay sesión, el layout protegido redirige al login. */
export default function Home() {
  redirect("/products");
}
