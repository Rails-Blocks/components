# frozen_string_literal: true

module Confetti
  # Wires the `confetti` Stimulus controller onto a button or any wrapper element.
  #
  #   <%= render Confetti::Component.new(label: "Celebrate") %>
  #   <%= render Confetti::Component.new(effect: :fireworks) do %><svg …></svg> Launch<% end %>
  #   <%= render Confetti::Component.new(tag: :div, on: :submit, effect: :cannons) do %><%= form_with … %><% end %>
  #   <%= render Confetti::Component.new(auto_fire: true, effect: :cannons) %>   (in a Turbo Stream or success page)
  #
  # Only values that differ from the controller defaults are written, so the markup stays short.
  class Component < ViewComponent::Base
    EFFECTS = %i[burst cannons fireworks].freeze
    ORIGINS = %i[element viewport].freeze
    VARIANTS = %i[primary secondary none].freeze

    # Same defaults as confetti_controller.js.
    NUMBER_DEFAULTS = {
      particle_count: 80,
      spread: 70,
      angle: 90,
      velocity: 40,
      gravity: 1,
      decay: 0.9,
      scalar: 1,
      duration: 3000
    }.freeze
    DEFAULT_COLORS = %w[#f43f5e #f97316 #facc15 #22c55e #06b6d4 #3b82f6 #a855f7 #ec4899].freeze

    VARIANT_CLASSES = {
      primary: "flex items-center justify-center gap-1.5 rounded-lg border border-neutral-400/30 bg-neutral-800 px-3.5 py-2 text-sm font-medium " \
               "whitespace-nowrap text-white shadow-sm transition-all duration-100 ease-in-out select-none hover:bg-neutral-700 active:scale-[0.97] " \
               "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-600 disabled:cursor-not-allowed disabled:opacity-50 " \
               "dark:bg-white dark:text-neutral-800 dark:hover:bg-neutral-100 dark:focus-visible:outline-neutral-200",
      secondary: "flex items-center justify-center gap-1.5 rounded-lg border border-neutral-200 bg-white/90 px-3.5 py-2 text-sm font-medium " \
                 "whitespace-nowrap text-neutral-800 shadow-xs transition-all duration-100 ease-in-out select-none hover:bg-neutral-50 active:scale-[0.97] " \
                 "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-600 disabled:cursor-not-allowed disabled:opacity-50 " \
                 "dark:border-white/10 dark:bg-neutral-700/50 dark:text-neutral-50 dark:hover:bg-neutral-700/75 dark:focus-visible:outline-neutral-200",
      none: nil
    }.freeze

    # @param label [String] Text of the button. Pass a block instead for richer content (label wins if both are given)
    # @param effect [Symbol] :burst (cone from the element), :cannons (both bottom corners) or :fireworks (random round bursts)
    # @param origin [Symbol] Where a burst starts: :element (the trigger) or :viewport (middle of the screen)
    # @param particle_count [Numeric] Pieces per shot (80)
    # @param spread [Numeric] Cone width in degrees (70); 360 sprays everywhere
    # @param angle [Numeric] Cone direction in degrees (90 is up)
    # @param velocity [Numeric] Initial speed (40)
    # @param gravity [Numeric] Fall speed (1); 0 floats
    # @param decay [Numeric] Share of its speed a piece keeps each frame (0.9)
    # @param scalar [Numeric] Size multiplier (1)
    # @param duration [Numeric] Lifetime in milliseconds (3000)
    # @param colors [Array<String>] CSS colors
    # @param shapes [Array<String>] "square", "strip", "circle", "star" or any text such as an emoji
    # @param auto_fire [Boolean] Fire once when the element connects (success page, Turbo Stream)
    # @param on [Symbol, String, false] Event that fires it. Defaults to :click, or to nothing with auto_fire. false: no trigger
    # @param tag [Symbol] Element to render. Defaults to :button, or :div with auto_fire
    # @param variant [Symbol] Button look: :primary, :secondary or :none. Defaults to :primary on buttons, :none on other tags
    # @param classes [String] Extra classes
    # @param html [Hash] Extra attributes (id, data, aria, type…). Extra data controllers and actions are added, not replaced
    def initialize(label: nil, effect: :burst, origin: :element, particle_count: nil, spread: nil, angle: nil, velocity: nil,
                   gravity: nil, decay: nil, scalar: nil, duration: nil, colors: nil, shapes: nil, auto_fire: false,
                   on: nil, tag: nil, variant: nil, classes: nil, html: {})
      super()
      @label = label.presence
      @effect = pick(:effect, effect, EFFECTS)
      @origin = pick(:origin, origin, ORIGINS)
      @numbers = { particle_count:, spread:, angle:, velocity:, gravity:, decay:, scalar:, duration: }
      @numbers.each do |option, number|
        raise ArgumentError, "#{option} must be a number" unless number.nil? || number.is_a?(Numeric)
      end
      @colors = list(:colors, colors)
      @shapes = list(:shapes, shapes)
      @auto_fire = auto_fire ? true : false
      @event = on.nil? ? ("click" unless @auto_fire) : on.presence&.to_s
      @tag = (tag || (@auto_fire ? :div : :button)).to_sym
      @variant = pick(:variant, variant || (@tag == :button ? :primary : :none), VARIANTS)
      @classes = classes
      @html = html
    end

    def before_render
      raise ArgumentError, "a confetti button needs a label: or content" if @tag == :button && body.blank?
    end

    def tag_name
      @tag
    end

    def body
      @label || content
    end

    def element_attributes
      data = { controller: "confetti" }.merge(values)
      data[:action] = "#{@event}->confetti#fire" if @event

      extra_data = (@html[:data] || {}).dup
      # Extra controllers and actions run alongside confetti, they don't replace it.
      data[:controller] = [data[:controller], extra_data.delete(:controller)].compact.join(" ")
      data[:action] = [data[:action], extra_data.delete(:action)].compact.join(" ").presence

      @html.merge(
        type: (@tag == :button ? @html.fetch(:type, "button") : @html[:type]),
        class: [VARIANT_CLASSES[@variant], @classes, @html[:class]].compact.join(" ").presence,
        data: data.merge(extra_data).compact
      ).compact
    end

    private

    # Only what differs from the controller defaults.
    def values
      values = {}
      values[:confetti_effect_value] = @effect.to_s unless @effect == :burst
      values[:confetti_origin_value] = @origin.to_s unless @origin == :element
      @numbers.each do |option, number|
        values[:"confetti_#{option}_value"] = number.to_s unless number.nil? || number == NUMBER_DEFAULTS[option]
      end
      values[:confetti_colors_value] = @colors.to_json unless @colors.nil? || @colors == DEFAULT_COLORS
      # Shapes are written whenever given: fireworks use round sparks unless shapes are set, even to the defaults.
      values[:confetti_shapes_value] = @shapes.to_json unless @shapes.nil?
      values[:confetti_auto_fire_value] = "true" if @auto_fire
      values
    end

    def pick(option, given, allowed)
      symbol = given.to_s.to_sym
      raise ArgumentError, "#{option} must be one of #{allowed.join(', ')}" unless allowed.include?(symbol)

      symbol
    end

    def list(option, given)
      return nil if given.nil?

      items = Array(given).map(&:to_s).compact_blank
      raise ArgumentError, "#{option} must have at least one entry" if items.empty?

      items
    end
  end
end
