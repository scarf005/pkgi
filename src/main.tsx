/* @refresh reload */
import "./index.css"
import { Route, Router } from "@solidjs/router"
import { render } from "solid-js/web"
import App from "./App.tsx"

render(
  () => (
    <Router>
      <Route path="*" component={App} />
    </Router>
  ),
  document.getElementById("root") as HTMLElement,
)
