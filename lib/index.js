// Permanent thinking-level slider — Host half.
// Pure UI plugin: the browser half ships via exports["./client"], discovered
// through the package.json dsh.client declaration. The client calls the host
// directly over the connection RPC face (connection.api.sessions.models /
// selectModel), so this host body needs no custom behavior.
/** Host plugin body — no host-side behavior for this surface plugin. */
function apply() {}
export { apply };
