import { TextInput } from "@/components/ui/texto";

interface InputProps {
	id?: string;
	type?: "text" | "password" | "email" | "number";
	value: string;
	onChange: (value: string) => void;
	placeholder?: string;
	required?: boolean;
	disabled?: boolean;
	className?: string;
	/** Enter (o "listo"/"ir" en el teclado del iPhone) llama a esto. */
	onSubmit?: () => void;
	/**
	 * Después de Enter el foco queda en el campo (para cargar varias cosas
	 * seguidas, como objetivos). Por defecto, Enter cierra el teclado.
	 */
	mantenerFocoAlEnviar?: boolean;
	autoFocus?: boolean;
	accessibilityLabel?: string;
}

export const Input = ({
	type = "text",
	value,
	onChange,
	placeholder,
	disabled = false,
	className = "",
	onSubmit,
	mantenerFocoAlEnviar = false,
	autoFocus,
	accessibilityLabel,
}: InputProps) => {
	return (
		<TextInput
			value={value}
			onChangeText={onChange}
			placeholder={placeholder}
			secureTextEntry={type === "password"}
			keyboardType={type === "email" ? "email-address" : type === "number" ? "numeric" : "default"}
			editable={!disabled}
			autoFocus={autoFocus}
			accessibilityLabel={accessibilityLabel ?? placeholder}
			onSubmitEditing={onSubmit ? () => onSubmit() : undefined}
			returnKeyType={onSubmit ? (type === "password" ? "go" : "done") : undefined}
			// `submitBehavior` es el de React Native; react-native-web todavía lee `blurOnSubmit`.
			submitBehavior={mantenerFocoAlEnviar ? "submit" : "blurAndSubmit"}
			blurOnSubmit={!mantenerFocoAlEnviar}
			className={`border-b border-slate-900 text-slate-900 w-full text-lg px-2 py-2 font-medium ${disabled ? "opacity-50" : ""} ${className}`}
		/>
	);
};
