import { useMutation } from "@tanstack/react-query";
import { logOut } from "../api/session.ts";

export function LogoutButton() {
  const logout = useMutation({ mutationFn: logOut });
  return (
    <div className="mt-4">
      <button
        type="button"
        className="button-secondary"
        disabled={logout.isPending}
        onClick={() => logout.mutate()}
      >
        ログアウト
      </button>
      {logout.isError && (
        <p role="alert" className="mt-4 text-danger">
          ログアウトできませんでした。通信を確かめて、もう一度押してください。
        </p>
      )}
    </div>
  );
}
