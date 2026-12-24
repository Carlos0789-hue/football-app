import { Icon } from "@/components/icons";
import { Jersey, type JerseyProps } from "./Jersey";

/** A jersey in a list, dimmed with a lock until the player has earned it. */
export function LockedJersey({ locked, ...jersey }: JerseyProps & { locked: boolean }) {
  return (
    <span className="relative block w-full">
      <span className={`block ${locked ? "opacity-45" : ""}`}>
        <Jersey {...jersey} />
      </span>
      {locked && (
        <span className="absolute inset-x-0 bottom-0 mx-auto grid h-6 w-6 place-items-center rounded-full bg-bg">
          <Icon name="lock" size={13} />
          <span className="sr-only">Locked</span>
        </span>
      )}
    </span>
  );
}
