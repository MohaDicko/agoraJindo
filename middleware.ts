import { withAuth } from "next-auth/middleware"

export default withAuth({
    pages: {
        signIn: "/login",
    },
})

export const config = {
    matcher: [
        /*
         * La consultation (/, /caisse, /tree, /members, /search, /inscription) est ouverte
         * sans authentification pour une transparence totale.
         * Seule la création de nouvelles fiches généalogiques (/person/new) exige une session.
         */
        "/person/new",
    ],
}
