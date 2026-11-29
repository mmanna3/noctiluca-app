import { act, fireEvent, render } from "@testing-library/react-native";
import { Input } from "@/components/ui/input-ui";
import { TipoListaObjetivoEnum } from "@/api/clients";

const mockCrearItem = jest.fn(async () => {});

jest.mock("@/sync/lecturas", () => ({ useListaObjetivos: () => ({ items: [] }) }));
jest.mock("@/sync/repositorio-objetivos", () => ({
	crearItemObjetivoLocal: (...args: unknown[]) => mockCrearItem(...(args as [])),
	editarItemObjetivoLocal: jest.fn(),
	eliminarItemObjetivoLocal: jest.fn(),
	reordenarItemsObjetivoLocal: jest.fn(),
	toggleItemObjetivoLocal: jest.fn(),
}));

const EditorListaObjetivos = require("@/pantallas/objetivos/editor-lista-objetivos").default;

describe("Enter envía", () => {
	test("Input llama a onSubmit al apretar Enter", async () => {
		const onSubmit = jest.fn();
		const { getByPlaceholderText } = await render(
			<Input value="x" onChange={() => {}} placeholder="Contraseña" onSubmit={onSubmit} />,
		);
		fireEvent(getByPlaceholderText("Contraseña"), "submitEditing");
		expect(onSubmit).toHaveBeenCalledTimes(1);
	});

	test("en objetivos, Enter agrega el objetivo y deja el campo listo para el siguiente", async () => {
		const { getByPlaceholderText } = await render(
			<EditorListaObjetivos tipo={TipoListaObjetivoEnum._1} clavePeriodo="2026-11-29" />,
		);
		await act(async () => {
			fireEvent.changeText(getByPlaceholderText("Agregar objetivo…"), "  llamar a mamá ");
		});
		await act(async () => {
			fireEvent(getByPlaceholderText("Agregar objetivo…"), "submitEditing");
		});
		const campo = getByPlaceholderText("Agregar objetivo…");
		expect(mockCrearItem).toHaveBeenCalledWith({
			listaTipo: TipoListaObjetivoEnum._1,
			listaClavePeriodo: "2026-11-29",
			texto: "llamar a mamá",
		});
		expect(campo.props.value).toBe("");
		expect(campo.props.submitBehavior).toBe("submit");
	});
});
