# frozen_string_literal: true

module Message
  class Component
    # The reactions and actions menu shared by every message inside one `message` controller,
    # plus the template for new reaction pills. Render it once, inside the controller element.
    #
    #   <%= render Message::Component::MenuComponent.new %>
    #   <%= render Message::Component::MenuComponent.new(
    #         reactions: [["🔥", "Fire"], ["👀", "Eyes"]],
    #         actions: [:reply, :copy, { name: "delete", label: "Delete", destructive: true }]) %>
    #
    # Built-in actions: :reply (fills the composer's reply preview, dispatches message:reply)
    # and :copy (copies the text, dispatches message:copy). Custom actions dispatch
    # message:action with their name and the message id.
    class MenuComponent < ViewComponent::Base
      DEFAULT_REACTIONS = [["👍", "Thumbs up"], ["❤️", "Heart"], ["😂", "Laughing"], ["😮", "Surprised"], ["🙏", "Thank you"]].freeze
      BUILT_IN_ACTIONS = %i[reply copy].freeze

      ITEM_CLASSES = "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-neutral-100 " \
                     "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-600 " \
                     "dark:hover:bg-neutral-700 dark:focus-visible:outline-neutral-200"

      # @param reactions [Array<Array(String, String)>, false] Emoji and accessible label pairs. false hides the emoji row (AI replies)
      # @param actions [Array<Symbol, Hash>] :reply, :copy, or { name:, label:, destructive: }
      # @param label [String] Accessible name of the menu
      def initialize(reactions: DEFAULT_REACTIONS, actions: BUILT_IN_ACTIONS, label: "Message actions")
        super()
        @reactions = reactions || []
        @actions = actions.map { |action| normalize_action(action) }
        @label = label
      end

      attr_reader :reactions, :actions, :label

      private

      def normalize_action(action)
        case action
        when :reply then { kind: :reply, label: "Reply" }
        when :copy then { kind: :copy, label: "Copy" }
        when Hash
          raise ArgumentError, "custom menu actions need a name and a label" if action[:name].blank? || action[:label].blank?

          { kind: :custom, name: action[:name].to_s, label: action[:label], destructive: action[:destructive] }
        else
          raise ArgumentError, "unknown menu action #{action.inspect}. Use #{BUILT_IN_ACTIONS.join(', ')} or { name:, label: }"
        end
      end
    end
  end
end
