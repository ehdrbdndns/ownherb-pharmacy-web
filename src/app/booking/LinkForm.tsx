// 앱 연결 입력: 이름 · 휴대폰 → [인증번호 받기] → 문자로 받은 6자리 → [확인].
// 앱 연결 화면(/start/link)이 쓴다. 인증번호 연결은 알림톡 링크 · 이름 · 번호 연결로 바뀔 자리다 (#127).
import { useState, type FormEvent } from "react";
import { useApi } from "../../api/context";
import { ApiError, errorMessage } from "../../api/errors";
import type { LinkStatus } from "../../api/types";
import { Button, TextField } from "../../ui";

const digits = (s: string) => s.replace(/\D/g, "");
/** 보이는 휴대폰 번호: 하이픈 없이 넣어도 010-1234-5678 꼴로 (보내기 전에 번호 모양을 확인하므로 늘 이 꼴이 된다) */
export const formatPhone = (s: string) => digits(s).replace(/^(\d{3})(\d{3,4})(\d{4})$/, "$1-$2-$3");

export function LinkForm({ onLinked }: { onLinked: (status: LinkStatus) => void }) {
  const api = useApi();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; phone?: string; code?: string; form?: string }>({});

  const send = async () => {
    const e: typeof errors = {};
    if (name.trim().length < 2) e.name = "이름을 두 글자 이상 넣어 주세요";
    if (!/^01\d{8,9}$/.test(digits(phone))) e.phone = "휴대폰 번호를 확인해 주세요 (예: 010-1234-5678)";
    setErrors(e);
    if (e.name || e.phone) return;
    setBusy(true);
    try {
      await api.link.requestCode({ name, phone });
      setSent(true);
      setCode("");
    } catch (err) {
      setErrors({ form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!sent) return void send();
    if (!/^\d{6}$/.test(code.trim())) return setErrors({ code: "문자로 받은 6자리 숫자를 넣어 주세요" });
    setBusy(true);
    try {
      onLinked(await api.link.confirm({ name, phone, code }));
    } catch (err) {
      setErrors(err instanceof ApiError && err.code === "wrong-code" ? { code: err.message } : { form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="link-form ui-stack" onSubmit={confirm} noValidate>
      <TextField
        label="이름"
        autoComplete="name"
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          setSent(false);
        }}
        error={errors.name}
      />
      <TextField
        label="휴대폰 번호"
        type="tel"
        inputMode="numeric"
        autoComplete="tel"
        placeholder="010-1234-5678"
        value={phone}
        onChange={(e) => {
          setPhone(e.target.value);
          setSent(false);
        }}
        error={errors.phone}
        hint="이 번호로 예약 알림과 상담 기록이 이어져요"
      />
      <Button variant={sent ? "quiet" : "secondary"} block={!sent} disabled={busy} onClick={send}>
        {sent ? "인증번호 다시 받기" : "인증번호 받기"}
      </Button>
      {sent && (
        <>
          <p className="link-sent" role="status">
            {formatPhone(phone)} 번호로 인증번호를 보냈어요.
          </p>
          <TextField
            label="인증번호 6자리"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(digits(e.target.value))}
            error={errors.code}
          />
          <Button type="submit" block disabled={busy}>
            확인
          </Button>
        </>
      )}
      {errors.form && (
        <p className="booking-error" role="alert">
          {errors.form}
        </p>
      )}
    </form>
  );
}
