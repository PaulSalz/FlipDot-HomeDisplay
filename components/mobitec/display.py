import esphome.codegen as cg
import esphome.config_validation as cv
from esphome import pins
from esphome.components import display, uart
from esphome.const import CONF_ADDRESS, CONF_HEIGHT, CONF_ID, CONF_WIDTH

CODEOWNERS = ["@flipdot"]
DEPENDENCIES = ["uart"]

mobitec_ns = cg.esphome_ns.namespace("mobitec")
MobitecDisplay = mobitec_ns.class_("MobitecDisplay", display.Display, uart.UARTDevice)

CONF_DE_PIN = "de_pin"
CONF_HEADER_WIDTH = "header_width"
CONF_HEADER_HEIGHT = "header_height"
CONF_BITMAP = "bitmap"

CONFIG_SCHEMA = cv.All(
    display.FULL_DISPLAY_SCHEMA.extend(
        {
            cv.GenerateID(): cv.declare_id(MobitecDisplay),
            cv.Optional(CONF_ADDRESS, default=0x06): cv.int_range(min=0, max=0xFF),
            cv.Required(CONF_WIDTH): cv.int_range(min=1),
            cv.Required(CONF_HEIGHT): cv.int_range(min=1),
            cv.Optional(CONF_HEADER_WIDTH): cv.int_range(min=1, max=255),
            cv.Optional(CONF_HEADER_HEIGHT): cv.int_range(min=1, max=255),
            cv.Optional(CONF_DE_PIN): pins.internal_gpio_output_pin_schema,
            # false für Displays, die nur die nativen Textbefehle verstehen
            # (z. B. 28x16) – der Bitmap-Frame würde sonst nativen Text löschen.
            cv.Optional(CONF_BITMAP, default=True): cv.boolean,
        }
    )
    .extend(uart.UART_DEVICE_SCHEMA)
    .extend(cv.COMPONENT_SCHEMA)
)


async def to_code(config):
    var = cg.new_Pvariable(config[CONF_ID])
    await display.register_display(var, config)
    await uart.register_uart_device(var, config)

    cg.add(var.set_dimensions(config[CONF_WIDTH], config[CONF_HEIGHT]))
    header_w = config.get(CONF_HEADER_WIDTH, config[CONF_WIDTH])
    header_h = config.get(CONF_HEADER_HEIGHT, config[CONF_HEIGHT])
    cg.add(var.set_header_dimensions(header_w, header_h))
    cg.add(var.set_address(config[CONF_ADDRESS]))
    cg.add(var.set_use_bitmap(config[CONF_BITMAP]))

    if CONF_DE_PIN in config:
        de = await cg.gpio_pin_expression(config[CONF_DE_PIN])
        cg.add(var.set_de_pin(de))
